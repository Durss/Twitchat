<template>
	<div class="componentlist">
		<Splitter>Message parsing</Splitter>
		<AppLangSelector />
		<div class="card-item section message">
			<ChatMessageChunksParser
				:chunks="messageChunks"
				v-if="messageChunks"
				channel="29961813"
				platform="twitch"
			/>
		</div>

		<Splitter>Buttons</Splitter>

		<div class="card-item section buttons">
			<div class="actions">
				<Checkbox v-model="loading">loading mode</Checkbox>
				<Checkbox v-model="type" :values="['link', 'button']">&lt;a&gt; mode</Checkbox>
				<Checkbox v-model="selected">selected mode</Checkbox>
				<Checkbox v-model="disabled">disabled</Checkbox>
			</div>

			<div class="list">
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal big</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					primary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary big</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					secondary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary big</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					alert
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert big</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					premium
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert big</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					primary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					secondary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					alert
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					premium
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal small</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					primary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary small</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					secondary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary small</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					alert
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert small</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					premium
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert small</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal big icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary big icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary big icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert big icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert big icon</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert icon</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Normal small icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Primary small icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Secondary small icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert small icon</TTButton
				>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
					>Alert small icon</TTButton
				>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					big
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>

				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					primary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					secondary
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					alert
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
				<TTButton
					href="https://twitchat.fr"
					target="_blank"
					:type="type"
					icon="twitchat"
					premium
					small
					:disabled="disabled"
					:loading="loading"
					:selected="selected"
				/>
			</div>

			<TTButton
				href="https://twitchat.fr"
				target="_blank"
				:type="type"
				icon="twitchat"
				big
				:disabled="disabled"
				:loading="loading"
				:selected="selected"
				>Full width button</TTButton
			>
			<TTButton
				href="https://twitchat.fr"
				target="_blank"
				:type="type"
				icon="twitchat"
				:disabled="disabled"
				:loading="loading"
				:selected="selected"
				>Full width button</TTButton
			>
			<TTButton
				href="https://twitchat.fr"
				target="_blank"
				:type="type"
				icon="twitchat"
				small
				:disabled="disabled"
				:loading="loading"
				:selected="selected"
				>Full width button</TTButton
			>
		</div>

		<Splitter>Switch buttons</Splitter>

		<div class="card-item section switches">
			<SwitchButton :labels="['Big', 'Big']" big />
			<SwitchButton :labels="['Big secondary', 'Big secondary']" big secondary />
			<SwitchButton :labels="['Big alert', 'Big alert']" big alert />

			<SwitchButton :labels="['Normal', 'Normal']" />
			<SwitchButton :labels="['Secondary', 'Secondary']" secondary />
			<SwitchButton :labels="['Alert', 'Alert']" alert />

			<SwitchButton :labels="['Small', 'Small']" small />
			<SwitchButton :labels="['Small secondary', 'Small secondary']" small secondary />
			<SwitchButton :labels="['Small alert', 'Small alert']" small alert />
		</div>

		<Splitter>Toggle buttons</Splitter>

		<div class="card-item section toggles">
			<ToggleButton big />
			<ToggleButton big secondary />
			<ToggleButton big alert />

			<ToggleButton />
			<ToggleButton secondary />
			<ToggleButton alert />

			<ToggleButton small />
			<ToggleButton small secondary />
			<ToggleButton small alert />
		</div>

		<Splitter>Toggle blocks</Splitter>

		<div class="card-item section toggleBlocks">
			<ToggleBlock title="Title" subtitle="subtitle" key="toggle1">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Medium box" medium key="toggle2">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Small box" subtitle="subtitle" small key="toggle3">
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Title" primary subtitle="subtitle" key="toggle4">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Medium box" primary medium key="toggle5">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Small box" small medium primary key="toggle6">
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Title" secondary subtitle="subtitle" key="toggle7">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Medium box" secondary medium key="toggle8">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Small box" small medium secondary key="toggle9">
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Title" premium subtitle="subtitle" key="toggle10">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Medium box" premium medium key="toggle11">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Small box" small medium premium key="toggle12">
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="No title color" noTitleColor small key="toggle13">
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>

			<ToggleBlock title="Error" error key="toggle14">
				<template #left_actions>
					<Icon name="dragZone" class="icon" />
				</template>
				<template #right_actions>
					<Icon name="cross" class="icon" />
				</template>
				<div>
					Laboris tempor velit incididunt velit enim. Lorem laboris nisi nostrud cupidatat
					mollit nostrud excepteur pariatur deserunt veniam ipsum minim ut. Reprehenderit
					ipsum voluptate tempor anim duis laborum veniam sint consectetur. Laboris Lorem
					laboris eu labore sit elit veniam in dolor velit sit sunt sint id. Ipsum sunt
					magna cupidatat reprehenderit.
				</div>
			</ToggleBlock>
		</div>

		<Splitter>Progress bar</Splitter>

		<div class="card-item section progressbars">
			<ProgressBar :percent="progresses[0]" :duration="100 * 60 * 1000" />
			<ProgressBar :percent="progresses[1]" :duration="100 * 60 * 1000" secondary />
			<ProgressBar :percent="progresses[2]" :duration="100 * 60 * 1000" alert />
			<ProgressBar :percent="progresses[2]" :duration="100 * 60 * 1000" premium />
			<ProgressBar :percent="progresses[3]" :duration="100 * 60 * 1000" />
			<TTButton class="restartBt" @click="resetProgressbars()" icon="refresh"
				>Restart</TTButton
			>
		</div>

		<Splitter>Sliders</Splitter>

		<div class="card-item section sliders">
			<Slider :modelValue="8" />
			<Slider :modelValue="12" secondary />
			<Slider :modelValue="2" alert />
			<Slider :modelValue="6" premium />
			<Slider :modelValue="5" disabled />
		</div>

		<Splitter>Tab menu</Splitter>

		<div class="card-item section tabmenus">
			<div>
				<TabMenu
					big
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					big
					primary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					big
					secondary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					big
					alert
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					big
					premium
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
			</div>
			<div>
				<TabMenu
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					primary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					secondary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					alert
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					premium
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
			</div>
			<div>
				<TabMenu
					small
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					small
					primary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					small
					secondary
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					small
					alert
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
				<TabMenu
					small
					premium
					:values="[0, 1, 2]"
					:labels="['item 1', 'item 2', 'item 3']"
					:icons="['', 'twitchat', 'spotify']"
				/>
			</div>
		</div>

		<Splitter>Placeholder</Splitter>

		<div class="card-item section center">
			<PlaceholderField
				v-model="placeholderTest"
				prefix="TEST_"
				label="Placeholder"
				placeholder="name..."
			/>
		</div>

		<Splitter>Text input with highlights</Splitter>

		<div class="card-item section highlightInputs">
			<Checkbox v-model="highlightEnabled">placeholders given</Checkbox>
			<TextInputWithHighlights
				v-model="highlightText"
				:placeholders="highlightEnabled ? editorPlaceholders : noPlaceholders"
				placeholder="value..."
			/>
			<TextInputWithHighlights
				v-model="highlightTextLong"
				:placeholders="highlightEnabled ? editorPlaceholders : noPlaceholders"
				placeholder="value..."
				minRows="5"
				multiline
			/>
		</div>

		<Splitter>Permissions</Splitter>

		<div class="card-item section center">
			<PermissionsForm v-model="permissions" />
		</div>

		<Splitter>Currency</Splitter>

		<div class="card-item section center">
			<CurrencyPatternInput v-model="currency" />
		</div>

		<Splitter>Parameters</Splitter>

		<div class="card-item section params">
			<ParamItem :paramData="param_bool" v-model="param_bool.value" />
			<ParamItem :paramData="param_color" />
			<ParamItem :paramData="param_slider" />
			<ParamItem :paramData="param_text" />
			<ParamItem :paramData="param_text" error />
			<ParamItem :paramData="param_textLong" />
			<ParamItem :paramData="param_textLong" error />
			<ParamItem :paramData="param_textPlaceholders" />
			<ParamItem :paramData="param_textShortPlaceholders" />
			<ParamItem :paramData="param_number" />
			<ParamItem :paramData="param_list" />
			<ParamItem :paramData="param_list" error />
			<ParamItem :paramData="param_listEdit" />
			<ParamItem :paramData="param_listEdit" error />
			<ParamItem :paramData="param_duration" />
			<ParamItem :paramData="param_duration" error />
		</div>

		<Splitter>Icons</Splitter>

		<div class="card-item section icons">
			<!-- Voluntary wrong icon name to show error state -->
			<Icon name="voluntary_error" class="icon" />

			<Icon
				v-for="(icon, index) in iconList"
				class="icon"
				:key="icon"
				:name="icon"
				@click="reloadIcon(index)"
				@mouseover="openTooltip($event, icon)"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import TTButton from "@/components/TTButton.vue";
import Checkbox from "@/components/Checkbox.vue";
import Icon from "@/components/Icon.vue";
import ProgressBar from "@/components/ProgressBar.vue";
import Slider from "@/components/Slider.vue";
import Splitter from "@/components/Splitter.vue";
import SwitchButton from "@/components/SwitchButton.vue";
import TabMenu from "@/components/TabMenu.vue";
import ToggleBlock from "@/components/ToggleBlock.vue";
import ChatMessageChunksParser from "@/components/messages/components/ChatMessageChunksParser.vue";
import ParamItem from "@/components/params/ParamItem.vue";
import type { TwitchDataTypes } from "@/types//twitch/TwitchDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import staticEmotes from "@/utils/twitch/staticEmoteList.json";
import { useTippy } from "vue-tippy";
import ToggleButton from "@/components/ToggleButton.vue";
import PlaceholderField from "@/components/PlaceholderField.vue";
import Utils from "@/utils/Utils";
import PermissionsForm from "@/components/PermissionsForm.vue";
import CurrencyPatternInput from "@/components/CurrencyPatternInput.vue";
import AppLangSelector from "@/components/AppLangSelector.vue";
import { defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

const TextInputWithHighlights = defineAsyncComponent(
	() => import("@/components/TextInputWithHighlights.vue"),
);

const type = ref<"button" | "link">("button");
const currency = ref("${AMOUNT}€");
const placeholderTest = ref("");
const disposed = ref(false);
const loading = ref(false);
const selected = ref(false);
const disabled = ref(false);
const progresses = ref<number[]>([]);
const iconList = ref<string[]>([]);
const permissions = ref(Utils.getDefaultPermissions(false, false, true, false, true, true));
const messageChunks = ref<TwitchatDataTypes.ParseMessageChunk[]>([]);
const highlightEnabled = ref(true);
const noPlaceholders: TwitchatDataTypes.PlaceholderEntry[] = [];
const highlightPlaceholders: TwitchatDataTypes.PlaceholderEntry[] = [
	{ tag: "USER", descKey: "triggers.placeholders.user", example: "Durss" },
	{ tag: "MESSAGE", descKey: "triggers.placeholders.message", example: "Hello there" },
	{ tag: "LIVE", descKey: "triggers.placeholders.my_stream_live", example: "true" },
];
const editorPlaceholders: TwitchatDataTypes.PlaceholderEntry[] = [
	...highlightPlaceholders,
	{ tag: "USER_ID", descKey: "triggers.placeholders.user_id", example: "29961813" },
	{
		tag: "VALUE_MY-VALUE",
		descKey: "triggers.placeholders.message",
		example: "42",
		globalTag: true,
		category: "value",
	},
	{
		tag: "MY_STREAM_LIVE",
		descKey: "triggers.placeholders.my_stream_live",
		example: "true",
		globalTag: true,
		category: "stream",
	},
];
const highlightText = ref(
	"Hello {USER}, you said {MESSAGE.truncate(20)} - {{USER}} is escaped and {NOPE} is unknown, plus enough text to make the field scroll horizontally {USER}",
);
const highlightTextLong = ref(
	[
		"{USER} just followed!",
		"",
		'{LIVE.bool("{USER} is live", "{USER} is offline")}',
		"AVeryLongWordWithoutAnySpaceThatMustBreakTheSameWayInTheMirrorThanInTheField{MESSAGE}",
		"\tTabbed {MESSAGE.uppercase}",
		"{{USER}} is escaped, {NOPE} is unknown",
		"Some more lines to make it scroll",
		"{USER}",
		"{MESSAGE}",
		"{LIVE}",
	].join("\n"),
);

const param_bool = ref<TwitchatDataTypes.ParameterData<boolean>>({
	type: "boolean",
	value: false,
	labelKey: "global.enabled",
});
const param_color = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "color",
	value: "#ff0000",
	label: "Color",
});
const param_slider = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "slider",
	value: 0,
	label: "Slider",
	min: 0,
	max: 10,
});
const param_text = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "",
	label: "Text",
	placeholder: "value...",
});
const param_textLong = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "",
	longText: true,
	label: "Text",
	placeholder: "value...",
});
const param_textPlaceholders = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "Hello {USER}, you said {MESSAGE.truncate(20)}",
	label: "Text with placeholders",
	placeholderList: highlightPlaceholders,
});
const param_textShortPlaceholders = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "Single line {USER} {LIVE}",
	longText: false,
	maxLength: 40,
	label: "Single line with placeholders",
	placeholderList: highlightPlaceholders,
});
const param_number = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "number",
	value: 0,
	label: "Count",
});
const param_list = ref<TwitchatDataTypes.ParameterData<string, string>>({
	type: "list",
	value: "",
	listValues: [
		{ value: "item1", label: "Item 1" },
		{ value: "item2", label: "Item 2" },
		{ value: "item1", label: "Item 3" },
	],
	label: "List",
});
const param_listEdit = ref<TwitchatDataTypes.ParameterData<string[], string>>({
	type: "editablelist",
	value: ["Item 2"],
	maxLength: 10,
	max: 2,
	options: ["Item 1", "Item 2", "Item 3"],
	label: "Editable List",
});
const param_duration = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "duration",
	value: 10 * 60,
	label: "Duration ({VALUE}s)",
});

const tooltipCreated: { [key: string]: boolean } = {};

onMounted(async () => {
	resetProgressbars();
	renderFrame();
	let iconListGlob = import.meta.glob("@/assets/icons/*.svg");
	const keys = Object.keys(iconListGlob).map((v) => v.replace(/.*\/(.*?).svg/, "$1"));
	iconList.value = keys;
	const emotes = staticEmotes as TwitchDataTypes.Emote[];
	TwitchUtils.loadEmoteSets("", emotes).then(() => {
		messageChunks.value = TwitchUtils.parseMessageToChunks(
			"Lorem ipsum @durss 2.54 sit amet LUL hehe durss consectetur google.fr DinoDance",
			undefined,
			true,
		);
		TwitchUtils.highlightChunks(messageChunks.value, ["@durss"]);
		// messageChunks.value = TwitchUtils.parseMessageToChunks("/announcepurple Are you a Twitch streamer? I'm using GivePLZ twitchat.fr TakeNRG, a full featured chat alternative for streamers. Take a look at it if you wish KomodoHype", undefined, true);
	});
});

onBeforeUnmount(() => {
	disposed.value = true;
});

function resetProgressbars(): void {
	progresses.value = [0.25, 0.25, 0.25, 0.95];
}

async function reloadIcon(index: number): Promise<void> {
	let prevName = iconList.value[index]!;
	iconList.value[index] = "";
	await nextTick();
	iconList.value[index]! = prevName;
}

/**
 * Create tooltip only when hovering the image.
 * This avoids huge lag on build if creating tooltip on every items
 * at once.
 *
 * @param event
 * @param iconName
 */
function openTooltip(event: MouseEvent, iconName: string): void {
	if (tooltipCreated[iconName] === true) return;
	tooltipCreated[iconName] = true;
	useTippy(event.currentTarget as HTMLImageElement, {
		content: iconName,
	});
}

function renderFrame(): void {
	if (disposed.value) return;
	requestAnimationFrame(() => renderFrame());
	for (let i = 0; i < progresses.value.length; i++) {
		progresses.value[i]! += 0.00003;
	}
}
</script>

<style scoped lang="less">
.componentlist {
	gap: 1em;
	display: flex;
	flex-direction: column;
	margin: 2em 0;
	color: var(--color-text);

	.section {
		margin: 0 2em;
	}

	.icons {
		gap: 5px;
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		color: var(--color-text);
		.icon {
			width: 4em;
			height: 4em;
			:deep(svg) {
				object-fit: cover;
			}
		}
	}

	.message {
		color: var(--color-text);
	}

	.buttons {
		gap: 1em;
		display: flex;
		flex-direction: column;
		.actions {
			align-self: center;
			gap: 1em;
			display: flex;
			flex-direction: row;
		}
		.list {
			display: grid;
			gap: 0.5em;
			grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
			justify-items: flex-start;
			align-items: flex-start;
		}
	}

	.switches {
		display: grid;
		gap: 2em;
		grid-template-columns: 1fr 1fr 1fr;
		justify-items: stretch;
		align-items: stretch;
	}

	.toggles {
		display: grid;
		gap: 0.5em;
		grid-template-columns: 1fr 1fr 1fr;
		justify-items: center;
		align-items: stretch;
	}

	.toggleBlocks {
		padding: 0.5em;
		@itemWidth: 400px;
		display: grid;
		gap: 1em;
		grid-template-columns: repeat(auto-fill, minmax(@itemWidth, 1fr));
	}

	.tabmenus {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		gap: 1em;
		justify-items: flex-start;
		align-items: flex-start;
		& > div {
			display: flex;
			flex-direction: column;
			gap: 0.5em;
		}
	}

	.progressbars {
		display: flex;
		flex-direction: column;
		flex-wrap: wrap;
		gap: 1em;
		& > div {
			// flex-basis: 300px;
			margin-bottom: 1em;
		}
		.restartBt {
			align-self: center;
		}
	}

	.sliders {
		gap: 1em;
		display: flex;
		flex-direction: column;
	}

	.params {
		display: flex;
		flex-direction: column;
		gap: 1em;
		align-items: center;
		color: var(--color-text);
		& > * {
			width: 600px;
		}
	}
	.highlightInputs {
		display: flex;
		flex-direction: column;
		gap: 1em;
		align-items: center;
		& > * {
			width: 600px;
		}
	}

	.center {
		align-items: center;
		justify-content: center;
	}
}
</style>
