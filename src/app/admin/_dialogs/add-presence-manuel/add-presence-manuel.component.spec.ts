import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddPresenceManuelComponent } from './add-presence-manuel.component';

describe('AddPresenceManuelComponent', () => {
  let component: AddPresenceManuelComponent;
  let fixture: ComponentFixture<AddPresenceManuelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddPresenceManuelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddPresenceManuelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
